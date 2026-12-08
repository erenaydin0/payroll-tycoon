import { useState } from 'react'
import { RARITIES, SKILL_IDS, type Skills } from '../../portfolio/card'
import { SKILLS } from '../../portfolio/skillTexts'
import { createProblem, CREATED_NAME_MAX, MAX_CREATED_LEGENDARY, type CreateRequest } from '../../portfolio/recruiting'
import { SPECIALTIES, SPECIALTY_IDS, type SpecialtyId } from '../../portfolio/specialty'
import { createForm, slotHas, spentPoints, type CreateRarity } from '../../portfolio/createView'
import type { CardTraitId } from '../../portfolio/traits'
import type { Portfolio } from '../../portfolio'
import { Framed, KaseButton, RarityTag } from './parts'

type Props = { pf: Portfolio; rarity: CreateRarity; balance: number; onCreate: (request: CreateRequest) => boolean; onKase: () => void; onBack: () => void }

/** The create-an-employee form: name, specialty, skill points that add up to the grade's total, and the trait picks. */
export default function CreateEmployee({ pf, rarity, balance, onCreate, onKase, onBack }: Props) {
  const form = createForm(rarity)
  const [name, setName] = useState('')
  const [specialty, setSpecialty] = useState<SpecialtyId>('food')
  const [second, setSecond] = useState<SpecialtyId>('retail')
  const [skills, setSkills] = useState<Skills>(form.start)
  const [picks, setPicks] = useState<(CardTraitId | undefined)[]>(() => form.slots.map((slot) => slot.options[0]?.id))
  const spent = spentPoints(skills)
  const left = form.total - spent
  const traits = form.slots.map((slot, i) => (slotHas(slot, picks[i]) ? picks[i] : slot.options[0]?.id))
  const request: CreateRequest = {
    rarity, name: name.trim(), specialty, skills, traits: traits as CardTraitId[],
    ...(form.second && { specialty2: second === specialty ? SPECIALTY_IDS.find((id) => id !== specialty) : second }),
  }
  const problem = createProblem(pf, request)
  const step = (id: keyof Skills, by: number) => setSkills((cur) => ({ ...cur, [id]: Math.max(form.min, Math.min(form.max, cur[id] + by)) }))
  return (
    <Framed rarity={rarity} className="pp-create">
      <button type="button" className="chip" onClick={onBack}>‹ Geri</button>
      <h3>Çalışan oluştur <RarityTag id={rarity} label={RARITIES[rarity].label} /></h3>
      {rarity === 'legendary' && <p className="pp-muted">Aynı anda en çok {MAX_CREATED_LEGENDARY} oluşturulmuş Efsanevi çalışabilir.</p>}
      <label className="pp-field">İsim
        <input type="text" value={name} maxLength={CREATED_NAME_MAX} placeholder="En çok 24 harf" autoComplete="off" onChange={(event) => setName(event.target.value)} />
      </label>
      <label className="pp-field">Uzmanlık
        <select className="management-select" value={specialty} onChange={(event) => setSpecialty(event.target.value as SpecialtyId)}>
          {SPECIALTY_IDS.map((id) => <option key={id} value={id}>{SPECIALTIES[id].label}</option>)}
        </select>
      </label>
      {form.second && <label className="pp-field">İkinci uzmanlık
        <select className="management-select" value={request.specialty2} onChange={(event) => setSecond(event.target.value as SpecialtyId)}>
          {SPECIALTY_IDS.filter((id) => id !== specialty).map((id) => <option key={id} value={id}>{SPECIALTIES[id].label}</option>)}
        </select>
      </label>}
      <fieldset className="pp-points">
        <legend>Beceri puanları · {left === 0 ? 'hepsi dağıtıldı' : left > 0 ? `${left} puan kaldı` : `${-left} puan fazla`}</legend>
        {SKILL_IDS.map((id) => (
          <div key={id} className="pp-point-row">
            <span>{SKILLS[id].label}</span>
            <button type="button" className="pp-step" aria-label={`${SKILLS[id].label} azalt`} disabled={skills[id] <= form.min} onClick={() => step(id, -1)}>−</button>
            <b>{skills[id]}<small>/{form.max}</small></b>
            <button type="button" className="pp-step" aria-label={`${SKILLS[id].label} artır`} disabled={skills[id] >= form.max || left <= 0} onClick={() => step(id, 1)}>+</button>
          </div>
        ))}
      </fieldset>
      {form.slots.map((slot, i) => (
        <label key={i} className="pp-field">{slot.label}
          <select className="management-select" value={traits[i]} onChange={(event) => setPicks((cur) => cur.map((p, j) => (j === i ? (event.target.value as CardTraitId) : p)))}>
            {slot.options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
          </select>
          <small>{slot.options.find((option) => option.id === traits[i])?.blurb}</small>
        </label>
      ))}
      <p className="pp-muted">Sadık gelir, gizli özelliği yoktur. Maaşını TL olarak sen ödersin.</p>
      {problem && <p className="pp-problem" role="alert">{problem}</p>}
      <div className="pp-create-foot">
        <small>Bakiyen: {balance} Kaşe</small>
        {problem ? <button type="button" className="chip" disabled>Oluştur · {form.price} Kaşe</button>
          : <KaseButton price={form.price} balance={balance} label="Oluştur" onBuy={() => { if (onCreate(request)) onBack() }} onKase={onKase} />}
      </div>
    </Framed>
  )
}
