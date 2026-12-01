import type { GameAction, GameState } from '../game'
import { tl } from '../format'
import Avatar from '../Avatar'
import HelpButton from '../HelpButton'
import { employeeLook } from '../look'
import {
  DEV_MAX,
  DEV_MAX_LEVEL,
  DEV_PROMOTION_MONTHS,
  PROGRAM_CAPACITY,
  PROGRAM_COST,
  PROGRAM_LICENCE,
  PROGRAM_ERROR,
  PROGRAM_MAINTENANCE,
  PROGRAM_POINTS,
  devCandidatesFor,
  devPoints,
  devSalary,
  devTitle,
  monthsLeft,
  programDone,
  teamPoints,
} from '../dev'

/** The software office on the team screen: the payroll program project, the programmers and this month's applicants. */
export default function DevPanel({ state, dispatch }: { state: GameState; dispatch: (action: GameAction) => void }) {
  const pf = state.portfolio!
  const { dev } = pf
  const firstWeek = pf.week === 1 && state.phase === 'week'
  const done = programDone(dev)
  const left = monthsLeft(dev)
  const candidates = dev.team.length < DEV_MAX ? devCandidatesFor(pf.seed, state.month, dev.team.map((d) => d.id)) : []
  return (
    <section className="dev-panel" aria-label="Yazılım ofisi">
      <h3 className="section-label">YAZILIM OFİSİ</h3>
      <div className="client-card program-card">
        <div className="client-top">
          <div><strong>Kendi bordro programımız</strong><small>{done ? 'Çalışıyor' : dev.started ? 'Geliştiriliyor' : 'Henüz başlamadı'}</small></div>
          <span className={`tag${done ? ' tag-ok' : ''}`}>{done ? 'Hazır' : dev.started ? `%${Math.round((dev.points / PROGRAM_POINTS) * 100)}` : tl(PROGRAM_COST)}</span>
        </div>
        {dev.started && !done && (
          <>
            <div className="bar" role="meter" aria-valuemin={0} aria-valuemax={PROGRAM_POINTS} aria-valuenow={dev.points}><span style={{ width: `${(dev.points / PROGRAM_POINTS) * 100}%` }} /></div>
            <small>{dev.points}/{PROGRAM_POINTS} puan · ekip ayda +{teamPoints(dev)} puan üretiyor{left === null ? ' · projede kimse yok' : ` · yaklaşık ${left} ay`}.</small>
          </>
        )}
        <small className="muted">
          {done
            ? `Basit Bordro Programı'nın yerini aldı: kapasite +${PROGRAM_CAPACITY}, hata payı −${PROGRAM_ERROR}. Başka ofislere lisanslayarak ayda ${tl(PROGRAM_LICENCE)} kazanırsın; lisans ve sunucu gideri ayda ${tl(PROGRAM_MAINTENANCE)}. Artık yazılımcıları isteğine göre azaltabilirsin.`
            : `Bittiğinde bordro işini hızlandırır: kapasite +${PROGRAM_CAPACITY}, hata payı −${PROGRAM_ERROR} ve başka ofislere lisanslayarak ayda ${tl(PROGRAM_LICENCE)} gelir (aylık bakım ${tl(PROGRAM_MAINTENANCE)}). Toplam ${PROGRAM_POINTS} iş puanı gerekir; yazılımcılar her ay seviyelerine göre puan ekler. Bitene kadar maaşlar ödenir ama gelir getirmez.`}
        </small>
        {!dev.started && (
          <div className="client-actions">
            <small>{dev.team.length === 0 ? 'Önce en az bir yazılımcı al.' : 'Proje ayın ilk haftasında başlatılır.'}</small>
            <button type="button" className="chip chip-solid" disabled={!firstWeek || dev.team.length === 0 || state.cash < PROGRAM_COST} onClick={() => dispatch({ type: 'START_PROGRAM' })}>Projeyi başlat · {tl(PROGRAM_COST)}</button>
          </div>
        )}
      </div>

      {dev.team.map((d) => (
        <div key={d.id} className="client-card">
          <div className="member">
            <Avatar look={employeeLook(d.name)} scale={2} label={d.name} />
            <div className="client-top"><div><strong>{d.name}</strong><small>{devTitle(d.level)} {'★'.repeat(d.level)}{'☆'.repeat(DEV_MAX_LEVEL - d.level)}</small></div><span className="tag">{tl(devSalary(d))}/ay</span></div>
          </div>
          <small className="muted">Ayda +{devPoints(d)} proje puanı. {d.level < DEV_MAX_LEVEL ? `Bir sonraki unvana ${DEV_PROMOTION_MONTHS - (d.tenure % DEV_PROMOTION_MONTHS)} ay var.` : 'Takımın mimarı.'}</small>
          {firstWeek && <div className="client-actions"><small>Çıkarırsan bir aylık maaş tazminat öder.</small><button type="button" className="chip" onClick={() => dispatch({ type: 'FIRE_DEV', devId: d.id })}>Yolları ayır</button></div>}
        </div>
      ))}
      {dev.team.length === 0 && <p className="empty-note">Yazılım ofisi boş. Aşağıdaki adaylardan birini al.</p>}

      {candidates.length > 0 && (
        <>
          <h3 className="section-label">BU AYKİ YAZILIMCI ADAYLARI <HelpButton title="Yazılımcılar"><p>Yazılımcıların da unvanları var: Stajyer yazılımcıdan Mimara. Seviyeleri arttıkça ayda daha çok proje puanı üretirler ama maaşları da artar. Çalışanlar sekiz ayda bir otomatik terfi eder.</p></HelpButton></h3>
          {candidates.map((c) => (
            <div key={c.id} className="client-card">
              <div className="member">
                <Avatar look={employeeLook(c.name)} scale={2} label={c.name} />
                <div className="client-top"><div><strong>{c.name}</strong><small>{devTitle(c.level)}</small></div><span className="tag">{tl(devSalary(c))}/ay</span></div>
              </div>
              <div className="client-actions">
                <small>Ayda +{devPoints(c)} proje puanı</small>
                <button type="button" className="chip chip-solid" disabled={!firstWeek} onClick={() => dispatch({ type: 'HIRE_DEV', candidateId: c.id })}>İşe al</button>
              </div>
            </div>
          ))}
        </>
      )}
    </section>
  )
}
