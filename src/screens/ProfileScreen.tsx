import { useState } from 'react'
import type { GameState } from '../game'
import { ACHIEVEMENTS } from '../achievements'
import { OFFICE_NAMES } from '../portfolio'
import { monthName } from '../calendar'
import Avatar from '../Avatar'
import { lookOf } from '../look'

type Props = {
  state: GameState
  saveMessage: string
  importMessage: string
  restoreOptions: { value: number; label: string }[]
  onDownload: () => void
  onUpload: () => void
  onRestore: (index: number) => void
  onFresh: () => void
}


export default function ProfileScreen({ state, saveMessage, importMessage, restoreOptions, onDownload, onUpload, onRestore, onFresh }: Props) {
  const [confirming, setConfirming] = useState(false)
  const profile = state.profile
  const initials = (profile?.founderName ?? '?').slice(0, 1).toLocaleUpperCase('tr-TR')
  return (
    <div className="screen">
      <header className="screen-head"><h2>Profil</h2></header>
      <div className="profile-card">
        {profile ? <Avatar look={lookOf(profile)} scale={2} label={profile.founderName} /> : <span className="avatar" aria-hidden="true">{initials}</span>}
        <div>
          <strong>{profile?.founderName ?? 'Kurucu'}</strong>
          <small>{profile?.companyName ?? 'Şirket'} · {state.portfolio ? OFFICE_NAMES[state.portfolio.level] : OFFICE_NAMES[1]} · {state.month}. ay ({monthName(state.month)})</small>
        </div>
      </div>

      {state.portfolio && (
        <>
          <h3 className="section-label">BAŞARIMLAR {state.portfolio.achievements.length}/{ACHIEVEMENTS.length}</h3>
          <ul className="achievement-list">
            {ACHIEVEMENTS.map((item) => {
              const got = state.portfolio!.achievements.includes(item.id)
              return (
                <li key={item.id} className={got ? 'is-got' : ''}>
                  <span aria-hidden="true">{got ? '★' : '☆'}</span>
                  <div><strong>{item.title}</strong><small>{item.text}</small></div>
                </li>
              )
            })}
          </ul>
        </>
      )}

      <h3 className="section-label">KAYIT</h3>
      <div className="stack">
        <p className="save-status" role="status">{saveMessage}</p>
        <button type="button" className="row-button" onClick={onDownload}>JSON yedeği indir</button>
        <button type="button" className="row-button" onClick={onUpload}>JSON yedeği yükle</button>
        <label htmlFor="restore-point" className="field-label">Kurtarma noktası</label>
        <select id="restore-point" className="row-button" defaultValue="" onChange={(event) => { const index = Number(event.target.value); if (event.target.value !== '') onRestore(index); event.target.value = '' }}>
          <option value="">Bir kayıt seç…</option>
          {restoreOptions.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
        </select>
        {importMessage && <p role="status" className="save-status">{importMessage}</p>}
      </div>

      <h3 className="section-label">OYUN</h3>
      <div className="stack">
        {!confirming && <button type="button" className="row-button row-danger" onClick={() => setConfirming(true)}>Yeni oyun başlat</button>}
        {confirming && (
          <div className="confirm-box" role="alertdialog" aria-label="Yeni oyun onayı">
            <p>Mevcut oyun ve kurtarma noktaları silinir. Önce JSON yedeği indirmeni öneririz.</p>
            <button type="button" className="danger-button" onClick={() => { setConfirming(false); onFresh() }}>Evet, sil ve baştan başla</button>
            <button type="button" className="secondary-button" onClick={() => setConfirming(false)}>Vazgeç</button>
          </div>
        )}
      </div>
      <p className="sheet-foot">Payroll Tycoon · Oyun verisi yalnızca bu cihazda saklanır.</p>
    </div>
  )
}
