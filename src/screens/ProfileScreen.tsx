import { useState } from 'react'
import { MAX_RESTORE_POINTS } from '../save'
import { COMPANY_NAME_MAX, FOUNDER_NAME_MAX, type GameState } from '../game'
import { MILESTONES as ACHIEVEMENTS } from '../goals/milestones' // interim: the account achievements screen (D2) replaces this card
import { OFFICE_NAMES } from '../portfolio'
import { monthName } from '../calendar'
import { tl } from '../format'
import Avatar from '../Avatar'
import CharacterCreator, { hasLocks } from '../CharacterCreator'
import Sheet from '../Sheet'
import { setSoundOn, soundOn } from '../sound'
import { musicOn, setMusicOn } from '../music'
import { lookOf, type Look } from '../look'
import ThemeSection from '../theme/ThemeSection'
import { BellIcon, ChevronIcon, DownloadIcon, EditIcon, HistoryIcon, MedalIcon, SlidersIcon, UploadIcon } from '../icons'
import { OFFICE_LIMIT_TEXT } from '../game/timeView'
import { isNative } from '../platform'
import { Lazy, NotificationsSheet } from '../app/lazy'
import { useNotificationSnapshot } from '../app/notificationStore'

export type RestoreOption = { index: number; month: number; cash: number; level: number }

type Props = {
  state: GameState
  saveMessage: string
  importMessage: string
  restoreOptions: RestoreOption[]
  onDownload: () => void
  onUpload: () => void
  onRestore: (index: number) => void
  onRename: (companyName: string, founderName: string) => void
  onLookChange: (look: Look) => void
  onFresh: () => void
  onOrders: () => void
}

export default function ProfileScreen({ state, saveMessage, importMessage, restoreOptions, onDownload, onUpload, onRestore, onRename, onLookChange, onFresh, onOrders }: Props) {
  const [confirming, setConfirming] = useState(false)
  const [sheet, setSheet] = useState<'achievements' | 'restore' | null>(null)
  const [editing, setEditing] = useState(false)
  const [appearance, setAppearance] = useState<Look | null>(null)
  const [sound, setSound] = useState(soundOn)
  const [music, setMusic] = useState(musicOn)
  const [notifying, setNotifying] = useState(false)
  const alerts = useNotificationSnapshot()
  const profile = state.profile
  const initials = (profile?.founderName ?? '?').slice(0, 1).toLocaleUpperCase('tr-TR')
  const got = state.portfolio?.milestones ?? []
  return (
    <div className="screen">
      <header className="screen-head"><h2>Profil</h2></header>
      {editing && profile ? (
        <NameForm company={profile.companyName} founder={profile.founderName} onCancel={() => setEditing(false)} onSave={(company, founder) => { onRename(company, founder); setEditing(false) }} />
      ) : (
        <div className="profile-card">
          {profile ? <Avatar look={lookOf(profile)} scale={2} label={profile.founderName} /> : <span className="avatar" aria-hidden="true">{initials}</span>}
          <div>
            <strong>{profile?.founderName ?? 'Kurucu'}</strong>
            <small>{profile?.companyName ?? 'Şirket'} · {state.portfolio ? OFFICE_NAMES[state.portfolio.level] : OFFICE_NAMES[1]} · {state.month}. ay ({monthName(state.month)})</small>
            <small className="journey">Şirketin {Math.floor((state.month - 1) / 12) + 1}. yılı</small>
          </div>
          {profile && <button type="button" className="icon-button" aria-label="Kurucu ve şirket adını değiştir" onClick={() => setEditing(true)}><EditIcon /></button>}
        </div>
      )}
      {profile && <button type="button" className="row-button row-icon" onClick={() => setAppearance(lookOf(profile))}><EditIcon /><span>Görünümü düzenle</span></button>}
      {appearance && <Sheet title="Kurucu görünümü" onClose={() => setAppearance(null)} footer={
        <button type="button" className="primary-button" disabled={hasLocks(appearance, state.portfolio?.level ?? 1)} onClick={() => { onLookChange(appearance); setAppearance(null) }}>Görünümü kaydet</button>
      }>
        <CharacterCreator look={appearance} onChange={setAppearance} officeLevel={state.portfolio?.level ?? 1} />
      </Sheet>}

      {state.portfolio && (
        <button type="button" className="achievement-card" onClick={() => setSheet('achievements')}>
          <span className="achievement-medal"><MedalIcon /></span>
          <span className="achievement-sum">
            <strong>Başarımlar</strong>
            <small>{got.length}/{ACHIEVEMENTS.length} açıldı</small>
            <i className="achievement-bar"><b style={{ width: `${(got.length / ACHIEVEMENTS.length) * 100}%` }} /></i>
          </span>
          <ChevronIcon />
        </button>
      )}

      <ThemeSection />

      <h3 className="section-label">KAYIT</h3>
      <div className="stack">
        <p className="save-status" role="status">{saveMessage}</p>
        <button type="button" className="row-button row-icon" onClick={onDownload}><DownloadIcon /><span>Kayıt indir<small>Oyunu bir dosya olarak sakla</small></span></button>
        <button type="button" className="row-button row-icon" onClick={onUpload}><UploadIcon /><span>Kayıt yükle<small>İndirdiğin bir kayıtla devam et</small></span></button>
        <button type="button" className="row-button row-icon" onClick={() => setSheet('restore')} disabled={restoreOptions.length === 0}><HistoryIcon /><span>Önceki bir aya dön<small>{restoreOptions.length ? `${restoreOptions.length} ay başı kaydı var` : 'Henüz kayıtlı ay yok'}</small></span></button>
        {importMessage && <p role="status" className="save-status">{importMessage}</p>}
      </div>

      <h3 className="section-label">OYUN</h3>
      <div className="stack">
        {state.portfolio && <button type="button" className="row-button row-icon" onClick={onOrders}><SlidersIcon /><span>Talimatlar<small>{OFFICE_LIMIT_TEXT(!!state.vip)}; kararları sen yokken bunlar verir</small></span></button>}
        {(isNative() || alerts.permission !== 'denied') && <button type="button" className="row-button row-icon" onClick={() => setNotifying(true)}><BellIcon /><span>Bildirimler<small>{alerts.settings.prefs.master ? 'Açık' : 'Kapalı'} · ofis kapanınca ve önemli anlarda haber verir</small></span></button>}
        <button type="button" className="row-button row-icon" role="switch" aria-checked={sound} onClick={() => { setSoundOn(!sound); setSound(!sound) }}>
          <SoundIcon on={sound} /><span>Ses ve titreşim<small>{sound ? 'Açık' : 'Kapalı'} · titreşim yalnızca Android'de</small></span>
        </button>
        <button type="button" className="row-button row-icon" role="switch" aria-checked={music} onClick={() => { setMusicOn(!music); setMusic(!music) }}>
          <MusicIcon on={music} /><span>Müzik<small>{music ? 'Açık · ofis büyüdükçe çalgılar artar' : 'Kapalı'}</small></span>
        </button>
        {!confirming && <button type="button" className="row-button row-danger" onClick={() => setConfirming(true)}>Yeni oyun başlat</button>}
        {confirming && (
          <div className="confirm-box" role="alertdialog" aria-label="Yeni oyun onayı">
            <p>Mevcut oyun ve kayıtlı aylar silinir. Önce kaydı indirmeni öneririz.</p>
            <button type="button" className="danger-button" onClick={() => { setConfirming(false); onFresh() }}>Evet, sil ve baştan başla</button>
            <button type="button" className="secondary-button" onClick={() => setConfirming(false)}>Vazgeç</button>
          </div>
        )}
      </div>
      <p className="sheet-foot">Payroll Tycoon · Oyun verisi yalnızca bu cihazda saklanır.</p>

      {notifying && <Lazy><NotificationsSheet onClose={() => setNotifying(false)} /></Lazy>}

      {sheet === 'achievements' && state.portfolio && (
        <Sheet full title={`Başarımlar ${got.length}/${ACHIEVEMENTS.length}`} onClose={() => setSheet(null)}>
          <ul className="achievement-list">
            {[...ACHIEVEMENTS].sort((a, b) => Number(got.includes(b.id)) - Number(got.includes(a.id))).map((item) => {
              const has = got.includes(item.id)
              return (
                <li key={item.id} className={has ? 'is-got' : ''}>
                  <span aria-hidden="true">{has ? '★' : '☆'}</span>
                  <div><strong>{item.title}</strong><small>{item.text}</small></div>
                </li>
              )
            })}
          </ul>
        </Sheet>
      )}

      {sheet === 'restore' && (
        <Sheet full title="Önceki bir aya dön" onClose={() => setSheet(null)}>
          <RestoreList state={state} options={restoreOptions} onRestore={(index) => { setSheet(null); onRestore(index) }} />
        </Sheet>
      )}
    </div>
  )
}

function NameForm({ company, founder, onSave, onCancel }: { company: string; founder: string; onSave: (company: string, founder: string) => void; onCancel: () => void }) {
  const [c, setC] = useState(company)
  const [f, setF] = useState(founder)
  return (
    <form className="name-form" onSubmit={(event) => { event.preventDefault(); onSave(c, f) }}>
      <label className="field"><span>Şirket adı</span><input id="rename-company" value={c} maxLength={COMPANY_NAME_MAX} onChange={(event) => setC(event.target.value)} autoComplete="off" /></label>
      <label className="field"><span>Kurucu adı</span><input id="rename-founder" value={f} maxLength={FOUNDER_NAME_MAX} onChange={(event) => setF(event.target.value)} autoComplete="off" /></label>
      <div className="name-form-actions">
        <button type="button" className="secondary-button" onClick={onCancel}>Vazgeç</button>
        <button type="submit" className="primary-button" disabled={!c.trim() || !f.trim()}>Kaydet</button>
      </div>
    </form>
  )
}

export function RestoreList({ state, options, onRestore }: { state: GameState; options: RestoreOption[]; onRestore: (index: number) => void }) {
  const [asking, setAsking] = useState<number | null>(null)
  return (
    <>
      <p className="sheet-note">Her ayın başı otomatik kaydedilir (son {MAX_RESTORE_POINTS} ay). Bir aya dönersen oyun o ayın başından devam eder; ondan sonraki aylar silinir.</p>
      <ul className="restore-list">
        {options.map((option) => {
          const current = option.month === state.month
          return (
            <li key={option.index}>
              <div>
                <strong>{option.month}. ay · {monthName(option.month)} başı{current ? ' (bu ay)' : ''}</strong>
                <small>Kasa {tl(option.cash)} · {OFFICE_NAMES[option.level as keyof typeof OFFICE_NAMES]}</small>
              </div>
              {asking === option.index ? (
                <span className="confirm-inline">
                  <button type="button" className="chip chip-danger" onClick={() => onRestore(option.index)}>Dön</button>
                  <button type="button" className="chip" onClick={() => setAsking(null)}>Vazgeç</button>
                </span>
              ) : (
                <button type="button" className="chip" onClick={() => setAsking(option.index)}>{current ? 'Ayı baştan oyna' : 'Bu aya dön'}</button>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}

function SoundIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 9h4l5-4v14l-5-4H4z" />
      {on ? <><path d="M16 9a4 4 0 0 1 0 6" /><path d="M19 6a8 8 0 0 1 0 12" /></> : <path d="M17 9l5 6M22 9l-5 6" />}
    </svg>
  )
}

function MusicIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 18V5l11-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="17" cy="16" r="3" />
      {!on && <path d="M3 3l18 18" />}
    </svg>
  )
}
