import { useState } from 'react'
import type { GameState } from '../game'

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

const SKIN_COLORS = { 1: '#f0b890', 2: '#d39a70', 3: '#9a6847' } as const

export default function ProfileScreen({ state, saveMessage, importMessage, restoreOptions, onDownload, onUpload, onRestore, onFresh }: Props) {
  const [confirming, setConfirming] = useState(false)
  const profile = state.profile
  const initials = (profile?.founderName ?? '?').slice(0, 1).toLocaleUpperCase('tr-TR')
  return (
    <div className="screen">
      <header className="screen-head"><h2>Profil</h2></header>
      <div className="profile-card">
        <span className="avatar" style={{ background: profile ? SKIN_COLORS[profile.skin] : '#d7d0c4' }} aria-hidden="true">{initials}</span>
        <div>
          <strong>{profile?.founderName ?? 'Kurucu'}</strong>
          <small>{profile?.companyName ?? 'Şirket'} · {state.portfolio ? `${state.portfolio.level}. seviye ofis` : '1. seviye ofis'} · {state.month}. ay</small>
        </div>
      </div>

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
